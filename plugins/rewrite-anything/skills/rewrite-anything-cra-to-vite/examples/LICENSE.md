# Licences of the proof material

- The Create React App original (fetched at build time, not copied): https://github.com/johndatserakis/koa-react-notes-web, MIT,
  (c) 2018 John Datserakis, pinned at commit 16036b6f5d8cf270c8ed72cd00377f7ed169ced9.
- `koa-react-notes/mock-api/`: ours. Its routes, response shapes and error bodies follow
  https://github.com/johndatserakis/koa-vue-notes-api (MIT, (c) John Datserakis) at commit 5bfcbfb77750553fbb72668aa8c33b0b69429fb4;
  its data (`fixtures.json`: one invented user and invented notes) is invented for this proof.
- `koa-react-notes/port/`: the Vite port. Its source, styles and configuration files are the original's (MIT, (c) 2018 John
  Datserakis), changed for Vite; the changes are ours under the same licence. Its binary files (the Quicksand fonts, SIL Open Font
  License, and the original's images and icons) are not copied: `fetch-assets.sh` fetches them from the original at its pin and
  checks them by sha256 (`port-assets.sha256`).
