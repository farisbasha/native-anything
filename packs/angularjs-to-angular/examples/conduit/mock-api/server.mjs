// Deterministic Conduit (RealWorld) API for the AngularJS Conduit proofs (angularjs-to-react, angularjs-to-angular). The read endpoints serve the JSON fixtures of
// mutoe/vue3-realworld-example-app (MIT, see ../../LICENSE.md), like the other Conduit proofs. The write endpoints answer the way
// the RealWorld API does, so that forms can be submitted and their errors shown: a wrong password and blank required fields are
// refused with 422 and the API's error object. Every answer depends only on the request, never on an earlier one: pages, a profile's favourites and the visitor's feed
// each get their own list, and the visitor's data and every write need the token of the one mock user.
// Usage: node server.mjs [port]   (default 18095)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const dir = path.join(import.meta.dirname, 'fixtures');
const port = Number(process.argv[2] ?? 18095);
const load = (n) => JSON.parse(fs.readFileSync(path.join(dir, `${n}.json`), 'utf8'));
const avatar = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#5cb85c"/><circle cx="32" cy="26" r="12" fill="#fff"/><rect x="12" y="42" width="40" height="22" rx="11" fill="#fff"/></svg>`;
const PASSWORD = 'secret-password';

const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, {
    'content-type': type,
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*',
  });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => {
      s += c;
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(s || '{}'));
      } catch {
        resolve({});
      }
    });
  });
// The RealWorld API's validation answer: { errors: { <field>: ["can't be blank"] } }, fields in the order given.
const blank = (obj, fields) => {
  const errors = {};
  for (const f of fields) if (!String(obj?.[f] ?? '').trim()) errors[f] = ["can't be blank"];
  return Object.keys(errors).length ? { errors } : null;
};

http
  .createServer(async (req, res) => {
    const origin = `http://${req.headers.host}`;
    // Avatars point at this server: no third-party image host, same pixels on every run.
    const local = (o) =>
      JSON.parse(
        JSON.stringify(o)
          .replace(/"image":"[^"]*"/g, `"image":"${origin}/img/avatar.svg"`)
          .replace(/"image":null/g, `"image":"${origin}/img/avatar.svg"`),
      );
    const url = new URL(req.url, origin);
    const p = url.pathname.replace(/^\/api/, '');
    if (req.method === 'OPTIONS') return send(res, 204, '');
    if (p === '/img/avatar.svg') return send(res, 200, avatar, 'image/svg+xml');
    const body = ['POST', 'PUT'].includes(req.method) ? await readBody(req) : {};
    // The token of the one mock user. Reading the visitor's own data or writing anything needs it, like the real API.
    const authed = req.headers.authorization === `Token ${load('user').user.token}`;
    const open = (req.method === 'POST' && (p === '/users/login' || p === '/users')) || req.method === 'GET';
    if (!open && !authed) return send(res, 401, { errors: { token: ['is missing'] } });
    if (req.method === 'GET' && p === '/user' && !authed) return send(res, 401, { errors: { token: ['is missing'] } });
    let m;
    if (req.method === 'GET' && p === '/articles') {
      const tag = url.searchParams.get('tag');
      const author = url.searchParams.get('author');
      const favorited = url.searchParams.get('favorited');
      const d = load(tag ? 'articles-of-tag' : 'articles');
      if (author) for (const a of d.articles) a.author.username = author;
      // a profile's favourites: the first three articles, marked as favourited by the visitor
      if (favorited) d.articles = d.articles.slice(0, 3).map((a) => ({ ...a, favorited: true, favoritesCount: a.favoritesCount + 1 }));
      if (favorited) d.articlesCount = 3;
      // page k (offset = k * limit) is the fixture list turned by k places, so every page differs and is the same on every run
      const limit = Number(url.searchParams.get('limit') ?? 10) || 10;
      const page = Math.floor(Number(url.searchParams.get('offset') ?? 0) / limit);
      const n = d.articles.length;
      if (n) d.articles = d.articles.map((_, i) => d.articles[(i + page) % n]);
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && p === '/articles/feed') {
      if (!authed) return send(res, 401, { errors: { token: ['is missing'] } });
      // the visitor's feed: the last four articles of the global list
      const d = load('articles');
      d.articles = d.articles.slice(-4);
      d.articlesCount = 4;
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && p === '/tags') return send(res, 200, load('tags'));
    if (req.method === 'GET' && (m = p.match(/^\/articles\/([^/]+)\/comments$/))) return send(res, 200, local(load('article-comments')));
    if (req.method === 'POST' && (m = p.match(/^\/articles\/([^/]+)\/comments$/))) {
      const bad = blank(body.comment, ['body']);
      if (bad) return send(res, 422, bad);
      const c = load('article-comments').comments[0];
      return send(res, 200, local({ comment: { ...c, id: 9001, body: body.comment.body, author: { ...load('user').user, following: false } } }));
    }
    if ((m = p.match(/^\/articles\/([^/]+)\/favorite$/)) && ['POST', 'DELETE'].includes(req.method)) {
      const d = load('article');
      d.article.slug = m[1];
      d.article.favorited = req.method === 'POST';
      d.article.favoritesCount = req.method === 'POST' ? 1 : 0;
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && (m = p.match(/^\/articles\/([^/]+)$/))) {
      const d = load('article');
      d.article.slug = m[1];
      return send(res, 200, local(d));
    }
    if (req.method === 'POST' && p === '/articles') {
      const bad = blank(body.article, ['title', 'description', 'body']);
      if (bad) return send(res, 422, bad);
      const d = load('article');
      Object.assign(d.article, body.article, { slug: 'new-article' });
      return send(res, 200, local(d));
    }
    if ((m = p.match(/^\/profiles\/([^/]+)\/follow$/)) && ['POST', 'DELETE'].includes(req.method)) {
      const d = load('profile');
      d.profile.username = decodeURIComponent(m[1]);
      d.profile.following = req.method === 'POST';
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && (m = p.match(/^\/profiles\/([^/]+)$/))) {
      const d = load('profile');
      d.profile.username = decodeURIComponent(m[1]);
      return send(res, 200, local(d));
    }
    if (req.method === 'POST' && p === '/users/login') {
      const u = body.user ?? {};
      const bad = blank(u, ['email', 'password']);
      if (bad) return send(res, 422, bad);
      if (u.password !== PASSWORD) return send(res, 422, { errors: { 'email or password': ['is invalid'] } });
      return send(res, 200, local(load('user')));
    }
    if (req.method === 'POST' && p === '/users') {
      const u = body.user ?? {};
      const bad = blank(u, ['username', 'email', 'password']);
      if (bad) return send(res, 422, bad);
      const d = load('user');
      Object.assign(d.user, { username: u.username, email: u.email });
      return send(res, 200, local(d));
    }
    if (req.method === 'GET' && p === '/user') return send(res, 200, local(load('user')));
    if (req.method === 'PUT' && p === '/user') {
      const d = load('user');
      const { password: _ignored, ...fields } = body.user ?? {};
      Object.assign(d.user, fields);
      return send(res, 200, local(d));
    }
    send(res, 404, { errors: { body: [`no mock for ${req.method} ${p}`] } });
  })
  .listen(port, '127.0.0.1', () => console.log(`conduit mock api on http://127.0.0.1:${port}`));
