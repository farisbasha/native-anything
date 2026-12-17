// After `vite build` and the SSR build of src/prerender.tsx: writes the page's first render (the static shell, no data) into
// dist/index.html at the start of <body>, so the browser parses it like the original's markup (dom.20); React then hydrates it.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.join(import.meta.dirname, '..');
const { render } = await import(pathToFileURL(path.join(root, 'dist-ssr', 'prerender.js')).href);
const p = path.join(root, 'dist', 'index.html');
const html = fs.readFileSync(p, 'utf8');
// The body must be exactly the render: React hydrates document.body, and any text left from the template (the whitespace around
// the script tag Vite moved into <head>) is a text node the client render does not have (React error #418).
const m = /<body>([\s\S]*)<\/body>/.exec(html);
if (!m) throw new Error('index.html: no <body>');
if (m[1].trim() !== '') throw new Error(`index.html: <body> holds more than whitespace: ${m[1].trim().slice(0, 80)}`);
// Nothing may follow </body>: the parser moves whitespace after </body> and </html> into the body, which adds to its last text node.
const tail = html.slice(m.index + m[0].length);
if (!/^\s*<\/html>\s*$/.test(tail)) throw new Error('index.html: something other than </html> after </body>');
fs.writeFileSync(p, `${html.slice(0, m.index)}<body>${render()}</body></html>`);
fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
