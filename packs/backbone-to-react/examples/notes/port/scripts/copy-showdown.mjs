// Showdown 0.3.1 is a browser script that also tries to be a CommonJS module: when `module`, `exports` and `require` exist (as in
// a bundle) it reads its extension folder with `fs` and `__dirname`, and the page stops with "__dirname is not defined". The
// original loads it with a <script> tag; the port does the same with the file of the pinned npm package, copied next to index.html.
import fs from 'node:fs';
import path from 'node:path';

const pkg = path.join(import.meta.dirname, '..', 'node_modules', 'showdown');
const version = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8')).version;
if (version !== '0.3.1') throw new Error(`showdown ${version}, expected 0.3.1 (the version the original vendors)`);
const to = path.join(import.meta.dirname, '..', 'public', 'vendor', 'showdown', 'showdown.js');
fs.mkdirSync(path.dirname(to), { recursive: true });
fs.copyFileSync(path.join(pkg, 'src', 'showdown.js'), to);
