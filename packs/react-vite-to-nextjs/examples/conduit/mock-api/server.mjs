// Deterministic Conduit (RealWorld) API for the react-vite-to-nextjs proof. Serves the JSON fixtures of mutoe/vue3-realworld-example-app
// (MIT, see ../../LICENSE.md) so that the Vite original and the Next.js port read exactly the same data, offline.
// Honours `limit` and `offset` the way the RealWorld spec says (the sample pages three articles at a time).
// Usage: node server.mjs [port]   (default 18095)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const dir = path.join(import.meta.dirname, 'fixtures');
const port = Number(process.argv[2] ?? 18095);
const load = (n) => JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8'));
const avatar = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#5cb85c"/><circle cx="32" cy="26" r="12" fill="#fff"/><rect x="12" y="42" width="40" height="22" rx="11" fill="#fff"/></svg>`;

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': type, 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

http
  .createServer((req, res) => {
    const origin = `http://${req.headers.host}`;
    // Avatars point at this server: no third-party image host, same pixels on every run.
    const local = (o) => JSON.parse(JSON.stringify(o).replace(/"image":"[^"]*"/g, `"image":"${origin}/img/avatar.svg"`).replace(/"image":null/g, `"image":"${origin}/img/avatar.svg"`));
    const url = new URL(req.url, origin);
    const p = url.pathname.replace(/^\/api/, '');
    if (req.method === 'OPTIONS') return send(res, 204, '');
    if (p === '/img/avatar.svg') return send(res, 200, avatar, 'image/svg+xml');
    let m;
    if (req.method === 'GET' && (p === '/articles' || p === '/articles/feed')) {
      const tag = url.searchParams.get('tag');
      const author = url.searchParams.get('author') ?? url.searchParams.get('favorited');
      const limit = Number(url.searchParams.get('limit') ?? 20);
      const offset = Number(url.searchParams.get('offset') ?? 0);
      const d = load(tag && p === '/articles' ? 'articles-of-tag' : 'articles');
      if (author) for (const a of d.articles) a.author.username = author;
      d.articles = d.articles.slice(offset, offset + limit);
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && p === '/tags') return send(res, 200, load('tags'));
    if (req.method === 'GET' && (m = p.match(/^\/articles\/([^/]+)\/comments$/))) return send(res, 200, local(load('article-comments')));
    if (req.method === 'GET' && (m = p.match(/^\/articles\/([^/]+)$/))) {
      const d = load('article');
      d.article.slug = decodeURIComponent(m[1]);
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && (m = p.match(/^\/profiles\/([^/]+)$/))) {
      const d = load('profile');
      d.profile.username = decodeURIComponent(m[1]);
      return send(res, 200, local(d));
    }
    if ((p === '/users/login' || p === '/users' || p === '/user') && ['GET', 'POST', 'PUT'].includes(req.method)) return send(res, 200, local(load('user')));
    send(res, 404, { errors: { body: [`no mock for ${req.method} ${p}`] } });
  })
  .listen(port, '127.0.0.1', () => console.log(`conduit mock api on http://127.0.0.1:${port}`));
