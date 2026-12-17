// After `vite build` and the SSR build of src/prerender.tsx: writes the first render of sign-in and sign-up into dist/*.html, at
// the start of <body>, so the browser parses it like the original's markup (dom.20). The module script that hydrates it stays.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.join(import.meta.dirname, '..');
const { pages } = await import(pathToFileURL(path.join(root, 'dist-ssr', 'prerender.js')).href);
for (const [file, render] of Object.entries(pages)) {
  const p = path.join(root, 'dist', file);
  const html = fs.readFileSync(p, 'utf8');
  if (!html.includes('<body>')) throw new Error(`${file}: no <body>`);
  fs.writeFileSync(p, html.replace('<body>', `<body>${render()}`));
}
fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
