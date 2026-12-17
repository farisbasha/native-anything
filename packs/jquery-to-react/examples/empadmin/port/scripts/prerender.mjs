// After `vite build` and the SSR build of src/prerender.tsx: writes the page's first render (the static shell, no data) into
// dist/index.html at the start of <body>, so the browser parses it like the original's markup (dom.20); React then hydrates it.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.join(import.meta.dirname, '..');
const { render } = await import(pathToFileURL(path.join(root, 'dist-ssr', 'prerender.js')).href);
const p = path.join(root, 'dist', 'index.html');
const html = fs.readFileSync(p, 'utf8');
if (!html.includes('<body>')) throw new Error('index.html: no <body>');
fs.writeFileSync(p, html.replace('<body>', `<body>${render()}`));
fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
