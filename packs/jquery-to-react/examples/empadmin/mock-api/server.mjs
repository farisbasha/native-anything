// Offline stand-in for the json-server the EmpAdmin application talks to (http://localhost:5000/employee).
// It answers the subset of json-server's REST interface the application uses, with json-server's shapes: GET /users,
// GET /users?userName=, POST /users, GET /jobs, GET /jobs/:id, POST /jobs, PATCH /jobs/:id, DELETE /jobs/:id. Bodies may be JSON
// or form-encoded (jQuery sends objects form-encoded). The data is ours (fixtures.json, invented names); it starts from that file
// and POST /__reset puts it back, which reset.sh calls before every capture run. New ids are max(id) + 1, as json-server does.
// Usage: node server.mjs [port]   (default 5000)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const port = Number(process.argv[2] ?? 5000);
const fresh = () => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures.json'), 'utf8'));
let db = fresh();

const send = (res, code, body) => {
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*',
  });
  res.end(JSON.stringify(body, null, 2));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => {
      s += c;
    });
    req.on('end', () => {
      if (!s) return resolve({});
      if ((req.headers['content-type'] ?? '').includes('json')) {
        try {
          return resolve(JSON.parse(s));
        } catch {
          return resolve({});
        }
      }
      resolve(Object.fromEntries(new URLSearchParams(s)));
    });
  });
// json-server stores form fields as strings, except that it turns a numeric `posted_by` and similar into what was sent; keep strings.
const nextId = (list) => list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const [, coll, id] = url.pathname.split('/');
    if (req.method === 'OPTIONS') return send(res, 204, {});
    if (req.method === 'POST' && url.pathname === '/__reset') {
      db = fresh();
      return send(res, 200, { reset: true });
    }
    if (!['employee'].includes(coll)) return send(res, 404, {});
    const list = db[coll];
    const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
    if (req.method === 'GET' && !id) {
      const filters = [...url.searchParams].filter(([k]) => !k.startsWith('_'));
      return send(res, 200, list.filter((x) => filters.every(([k, v]) => String(x[k]) === v)));
    }
    const i = id ? list.findIndex((x) => String(x.id) === id) : -1;
    if (req.method === 'GET') return i < 0 ? send(res, 404, {}) : send(res, 200, list[i]);
    if (req.method === 'POST' && !id) {
      const { id: _empty, ...fields } = body;
      const item = { ...fields, id: nextId(list) };
      list.push(item);
      return send(res, 201, item);
    }
    if (i < 0) return send(res, 404, {});
    if (req.method === 'PUT') {
      list[i] = { ...body, id: list[i].id };
      return send(res, 200, list[i]);
    }
    if (req.method === 'PATCH') {
      list[i] = { ...list[i], ...body, id: list[i].id };
      return send(res, 200, list[i]);
    }
    if (req.method === 'DELETE') {
      list.splice(i, 1);
      return send(res, 200, {});
    }
    send(res, 404, {});
  })
  .listen(port, '127.0.0.1', () => console.log(`EmpAdmin mock api on http://127.0.0.1:${port}`));
