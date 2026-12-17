// The web front of both sides: serves one built application folder (the Vite build of the original, or the Next.js export of the
// port) and passes the sync-server's own addresses to the sync-server. Usage: node serve.mjs <web-root> <port> <sync-server-port>
// Why not the sync-server alone, as Actual deploys it: it limits every client to 500 requests a minute, static files included, and
// one fresh load of the application is about 150 requests, so the third state of a flow got "Too many requests". The headers below
// are the ones the sync-server sends with every response (packages/sync-server/src/app.ts at the pinned commit), so the page runs
// the same: cross-origin isolated (SharedArrayBuffer for the database worker) under the same content security policy.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const [root, port, apiPort] = process.argv.slice(2);
const webRoot = path.resolve(root);
const API = new Set(['sync', 'account', 'api-keys', 'gocardless', 'simplefin', 'pluggyai', 'akahu', 'enablebanking', 'secret',
  'cors-proxy', 'admin', 'openid', 'mode', 'info', 'health', 'metrics']);
const HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Content-Security-Policy': [
    "default-src 'self' blob:",
    "img-src 'self' blob: data:",
    "script-src 'self' 'unsafe-eval' blob:",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    'connect-src http: https:',
  ].join('; '),
};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8', '.sql': 'text/plain; charset=utf-8', '.sqlite': 'application/octet-stream', '.map': 'application/json' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (API.has(url.pathname.split('/')[1])) {
    const up = http.request({ host: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers: req.headers }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on('error', () => { res.writeHead(502); res.end(); });
    req.pipe(up);
    return;
  }
  let file = path.join(webRoot, decodeURIComponent(url.pathname));
  if (!file.startsWith(webRoot) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(webRoot, 'index.html');
  res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(Number(port), '127.0.0.1');
