// The port: a route table. Each unit of the plan lives in its own file (read.mjs, write.mjs) and exports `routes`:
// [method, path pattern, handler(ctx)]; a handler returns [status, body].
import http from 'node:http';

import { routes as readRoutes } from './read.mjs';
import { resetStore } from './store.mjs';
import { routes as writeRoutes } from './write.mjs';

const port = Number(process.env.PORT ?? 3001);
const table = [['POST', /^\/__reset$/, () => (resetStore(), [200, { ok: true }])], ...readRoutes, ...writeRoutes];

async function readBody(req) {
  let s = '';
  for await (const c of req) s += c;
  try {
    return JSON.parse(s || '{}');
  } catch {
    return null;
  }
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    for (const [method, re, handler] of table) {
      const m = req.method === method && url.pathname.match(re);
      if (!m) continue;
      const body = method === 'POST' || method === 'PUT' ? await readBody(req) : undefined;
      const [status, out] = await handler({ params: m.slice(1), query: url.searchParams, body });
      res.writeHead(status, { 'content-type': 'application/json' });
      return res.end(out === undefined ? '' : JSON.stringify(out));
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'not found' }));
  })
  .listen(port, '127.0.0.1');
