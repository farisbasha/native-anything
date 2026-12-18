#!/usr/bin/env node
// A static host for one built site, the same for both sides of the API proof: the original's `public/` and the port's export are
// served by this one program, so a status or a Content-Type that differs comes from the files, never from two servers.
// Usage: node serve.mjs <dir> <port>
// A path is looked up as rewrite-anything's web capture does (src/modes/app/drivers/web/capture.ts, serveStatic): the file, then
// `<path>.html`, then `<path>/index.html`, then the build's own `404.html` with status 404. GET and HEAD only. No dependency. MIT.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '.');
const port = Number(process.argv[3] ?? 18121);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
const isFile = (f) => (f === root || f.startsWith(root + path.sep)) && fs.existsSync(f) && fs.statSync(f).isFile();

http
  .createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return void res.writeHead(405).end();
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    } catch {
      return void res.writeHead(400).end();
    }
    let file = path.join(root, pathname);
    if (!file.startsWith(root)) return void res.writeHead(403).end();
    let status = 200;
    if (!isFile(file)) {
      const bare = file.replace(/[\\/]+$/, '');
      const found = [`${bare}.html`, path.join(bare, 'index.html')].find(isFile);
      if (found) file = found;
      else if (isFile(path.join(root, '404.html'))) {
        file = path.join(root, '404.html');
        status = 404;
      } else return void res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found\n');
    }
    res.writeHead(status, { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream' });
    if (req.method === 'HEAD') return void res.end();
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '127.0.0.1');
