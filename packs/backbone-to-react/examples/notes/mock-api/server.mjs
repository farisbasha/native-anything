// Offline stand-in for the backend the Notes application was written for: notes-rest/server.js of ryan-roemer/backbone-testing
// at the pinned commit (Express 3 with Mongoose 3.6 on MongoDB). It answers the same five routes with the same shapes, read from
// that file: GET /api/notes (every note, in the order they were stored), POST /api/notes (201, the stored note), GET, PUT and
// DELETE /api/notes/:id (200; PUT sets only `title` and `text`, DELETE answers with the removed note). A note is serialised as
// Mongoose does with `toJSON: { virtuals: true }`: `title`, `text`, `createdAt`, `_id`, `__v` and the virtual `id` (= `_id`).
// The schema trims `title` and `text` on create and gives defaults ("" and "*Edit your note!*"); an update does not run setters
// in Mongoose 3, so PUT stores what it gets. New ids are 24 hex digits counting up from a fixed start, so two runs give the
// same ids. CORS headers are added because the page is served from another port (the original server was same-origin).
// The data is ours (fixtures.json, invented notes). POST /__reset puts it back; reset.sh calls it before every capture run.
// Usage: node server.mjs [port]   (default 18095)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const port = Number(process.argv[2] ?? 18095);
const fresh = () => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures.json'), 'utf8')).notes;
let notes = fresh();
let counter = 0;

const json = (n) => ({ title: n.title, text: n.text, createdAt: n.createdAt, _id: n._id, __v: n.__v, id: n._id });
const nextId = () => `6600000000000000000${String(1000 + ++counter).padStart(5, '0')}`;
const date = (v) => {
  const d = v === undefined ? new Date() : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

const send = (res, code, body) => {
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-cache',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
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
      try {
        resolve(s ? JSON.parse(s) : {});
      } catch {
        resolve({});
      }
    });
  });
const str = (v, fallback) => (v === undefined || v === null ? fallback : String(v));

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === 'OPTIONS') return send(res, 204, {});
    if (req.method === 'POST' && url.pathname === '/__reset') {
      notes = fresh();
      counter = 0;
      return send(res, 200, { reset: true });
    }
    const m = url.pathname.match(/^\/api\/notes(?:\/([^/]+))?$/);
    if (!m) return send(res, 404, {});
    const id = m[1];
    if (!id && req.method === 'GET') return send(res, 200, notes.map(json));
    if (!id && req.method === 'POST') {
      const body = await readBody(req);
      const note = {
        title: str(body.title, '').trim(),
        text: str(body.text, '*Edit your note!*').trim(),
        createdAt: date(body.createdAt),
        _id: nextId(),
        __v: 0,
      };
      notes.push(note);
      return send(res, 201, json(note));
    }
    // Mongoose answers an id that is not an ObjectId with a CastError (the server's handler: 500 and the error text).
    if (!id || !/^[0-9a-f]{24}$/.test(id)) return send(res, 500, { err: `CastError: Cast to ObjectId failed for value "${id}" at path "_id"` });
    const i = notes.findIndex((n) => n._id === id);
    // The server calls toJSON on a missing note and its request fails; answer 500 like an unhandled error.
    if (i < 0) return send(res, 500, { err: 'TypeError: Cannot call method \'toJSON\' of null' });
    if (req.method === 'GET') return send(res, 200, json(notes[i]));
    if (req.method === 'PUT') {
      const body = await readBody(req);
      notes[i] = { ...notes[i], title: body.title, text: body.text };
      return send(res, 200, json(notes[i]));
    }
    if (req.method === 'DELETE') {
      const [gone] = notes.splice(i, 1);
      return send(res, 200, json(gone));
    }
    send(res, 404, {});
  })
  .listen(port, '127.0.0.1', () => console.log(`notes mock api on http://127.0.0.1:${port}`));
