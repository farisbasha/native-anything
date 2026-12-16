// The original: a notes service on node:http. Its rules are on purpose a little unusual (ids start at 100, a hyphen
// splits words, #tags are lower-cased and kept once), so a port has to read them here rather than guess.
import http from 'node:http';

const port = Number(process.env.PORT ?? 3000);
let notes = [];
let nextId = 100;

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => {
      s += c;
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(s || '{}'));
      } catch {
        resolve(null);
      }
    });
  });
}

const countWords = (t) => t.split(/[\s-]+/).filter(Boolean).length;
const tagsOf = (t) => [...new Set((t.match(/#(\w+)/g) ?? []).map((x) => x.slice(1).toLowerCase()))];

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const one = url.pathname.match(/^\/api\/notes\/(\d+)$/);
    if (req.method === 'POST' && url.pathname === '/__reset') {
      notes = [];
      nextId = 100;
      return send(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/api/notes') {
      const tag = url.searchParams.get('tag');
      const list = notes.filter((n) => !tag || n.tags.includes(tag.toLowerCase()));
      return send(res, 200, { notes: list, count: list.length });
    }
    if (req.method === 'GET' && one) {
      const n = notes.find((x) => x.id === Number(one[1]));
      return n ? send(res, 200, { note: n }) : send(res, 404, { error: 'no such note' });
    }
    if (req.method === 'POST' && url.pathname === '/api/notes') {
      const b = await readBody(req);
      const text = typeof b?.text === 'string' ? b.text.trim() : '';
      if (!text) return send(res, 422, { errors: { text: ['is empty'] } });
      const note = { id: nextId++, text, words: countWords(text), tags: tagsOf(text) };
      notes.push(note);
      return send(res, 201, { note });
    }
    if (req.method === 'DELETE' && one) {
      const i = notes.findIndex((x) => x.id === Number(one[1]));
      if (i < 0) return send(res, 404, { error: 'no such note' });
      notes.splice(i, 1);
      return send(res, 204);
    }
    send(res, 404, { error: 'not found' });
  })
  .listen(port, '127.0.0.1');
