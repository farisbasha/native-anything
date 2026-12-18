// Gatsby writes the page of createPage("/404") twice: /404/index.html and /404.html, which static hosts serve for unknown
// addresses, without a robots tag. Next.js marks every page it renders for /404 and its not-found page `noindex`, and writes
// 404.html from not-found.tsx. So: the /404/ page without that tag, copied to 404.html, as in the original (pack rule pages.04).
import fs from 'node:fs';
import path from 'node:path';

const out = path.resolve(import.meta.dirname, '..', 'out');
const tag = '<meta name="robots" content="noindex"/>';
const html = fs.readFileSync(path.join(out, '404', 'index.html'), 'utf8');
if (html.split(tag).length !== 2) throw new Error(`expected one ${tag} in out/404/index.html`);
const page = html.replace(tag, '');
fs.writeFileSync(path.join(out, '404', 'index.html'), page);
fs.writeFileSync(path.join(out, '404.html'), page);
