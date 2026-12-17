// The original: a small shop on node:http. State is in memory; POST /__reset puts the seed back.
import http from 'node:http';

import { routes as carts } from './lib/carts.mjs';
import { routes as customers } from './lib/customers.mjs';
import { routes as orders } from './lib/orders.mjs';
import { routes as pricing } from './lib/pricing.mjs';
import { routes as products } from './lib/products.mjs';
import { routes as reports } from './lib/reports.mjs';
import { reset } from './lib/store.mjs';

const port = Number(process.env.PORT ?? 3000);
const table = [
  ['POST', /^\/__reset$/, () => (reset(), [200, { ok: true }])],
  ...products,
  ...customers,
  ...carts,
  ...pricing,
  ...orders,
  ...reports,
];

async function readBody(req) {
  let s = '';
  for await (const c of req) s += c;
  if (!s) return {};
  return JSON.parse(s);
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, out, type = 'application/json') => {
      res.writeHead(status, { 'content-type': type });
      res.end(out === undefined ? '' : typeof out === 'string' && type !== 'application/json' ? out : JSON.stringify(out));
    };
    for (const [method, re, handler] of table) {
      const m = req.method === method && url.pathname.match(re);
      if (!m) continue;
      let body;
      if (method !== 'GET') {
        try {
          body = await readBody(req);
        } catch {
          return send(400, { error: 'bad json' });
        }
      }
      let result;
      try {
        result = handler({
          params: m.slice(1).map(decodeURIComponent),
          query: url.searchParams,
          body,
          headers: req.headers,
        });
      } catch {
        return send(500, { error: 'internal error' });
      }
      const [status, out, type] = result;
      return send(status, out, type);
    }
    send(404, { error: 'not found' });
  })
  .listen(port, '127.0.0.1');
