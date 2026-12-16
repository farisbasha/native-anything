// RealWorld (Conduit) API, ported from the Go Gin reference to Express. In-memory state, no extra services.
'use strict';
const crypto = require('node:crypto');
const express = require('express');

const JWT_SECRET = 'rwa-port-secret';
const app = express();
app.disable('x-powered-by');
app.disable('etag');
app.use(express.raw({ type: () => true, limit: '2mb' }));

// ---------------------------------------------------------------- state
const users = []; // {id, username, email, bio, image, hash}
const follows = new Set(); // `${followerId}:${followedId}`
const articles = []; // {id, seq, slug, title, description, body, authorId, tags[], createdAt, updatedAt, deleted}
const favorites = new Set(); // `${userId}:${articleId}`
const comments = []; // {id, articleId, authorId, body, createdAt, updatedAt, deleted}
const tags = []; // names, creation order
const usedSlugs = new Set(); // soft-deleted articles keep their slug, like the reference
let articleSeq = 0;

// ---------------------------------------------------------------- helpers
const b64 = (b) => Buffer.from(b).toString('base64url');
function genToken(id) {
  const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64(JSON.stringify({ id, exp: Math.floor(Date.now() / 1000) + 86400 }));
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
function parseToken(t) {
  const parts = t.split('.');
  if (parts.length !== 3) return null;
  try {
    const head = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    if (head.alg !== 'HS256') return null;
    const sig = crypto.createHmac('sha256', JWT_SECRET).update(`${parts[0]}.${parts[1]}`).digest('base64url');
    if (sig !== parts[2]) return null;
    const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (typeof claims.exp === 'number' && claims.exp < Date.now() / 1000) return null;
    return claims;
  } catch {
    return null;
  }
}
const hashPassword = (p) => {
  const salt = crypto.randomBytes(8).toString('hex');
  return `${salt}:${crypto.scryptSync(p, salt, 32).toString('hex')}`;
};
const checkPassword = (p, h) => {
  const [salt, hex] = h.split(':');
  return crypto.timingSafeEqual(Buffer.from(hex, 'hex'), crypto.scryptSync(p, salt, 32));
};
const ts = (ms) => {
  const iso = new Date(ms).toISOString(); // 2026-01-02T03:04:05.120Z
  const [main, frac] = iso.slice(0, -1).split('.');
  const f = frac.replace(/0+$/, '');
  return f ? `${main}.${f}Z` : `${main}Z`;
};
const errors = (obj) => ({ errors: obj });
const err1 = (key, msg) => errors({ [key]: [msg] });
const sortedKeys = (o) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));
const nullIfEmpty = (s) => (s === null || s === undefined || s === '' ? null : s);
const runes = (s) => [...s].length;

const SUBS = { '"': '', "'": '', '’': '', '‒': '-', '–': '-', '—': '-', '―': '-', '&': 'and', '@': 'at' };
function makeSlug(title) {
  let s = title.trim();
  s = [...s].map((ch) => (ch in SUBS ? SUBS[ch] : ch)).join('');
  s = s.replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/Æ/g, 'AE').replace(/ø/g, 'o').replace(/Ø/g, 'O');
  s = s.normalize('NFKD').replace(/[̀-ͯ]/g, '');
  s = s.toLowerCase().replace(/[^a-z0-9\-_]+/g, '-').replace(/-+/g, '-').replace(/^[-_]+|[-_]+$/g, '');
  return s;
}
function uniqueSlug(base) {
  let cand = base;
  for (let n = 2; usedSlugs.has(cand); n++) cand = `${base}-${n}`;
  return cand;
}

// ---------------------------------------------------------------- validation (mirrors go-playground/validator tags)
const EMAIL = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
function isUrl(s) {
  try {
    const u = new URL(s);
    return u.host !== '' || u.hash !== '' || !s.slice(u.protocol.length).startsWith('/');
  } catch {
    return false;
  }
}
/** First failing rule for a string value, as validator reports it (one message per field). */
function check(value, rules) {
  for (const r of rules) {
    if (r === 'required' && (value === undefined || value === null || value === '')) return "can't be blank";
    const m = /^(min|max)=(\d+)$/.exec(r);
    if (m && value !== undefined && value !== null && value !== '') {
      const n = runes(value);
      if (m[1] === 'min' && n < Number(m[2])) return `is too short (minimum is ${m[2]} characters)`;
      if (m[1] === 'max' && n > Number(m[2])) return `is too long (maximum is ${m[2]} characters)`;
    }
    if (r === 'email' && value && !EMAIL.test(value)) return 'is invalid';
    if (r === 'url' && value && !isUrl(value)) return 'is invalid';
  }
  return null;
}
const ci = (obj, key) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return undefined;
  const k = Object.keys(obj).find((x) => x.toLowerCase() === key.toLowerCase());
  return k === undefined ? undefined : { v: obj[k] };
};
const BODY_INVALID = Symbol('body-invalid');
/** The `{wrapper: {...}}` object of a request body, per Gin's content-type based binding. */
function bindWrapper(req, wrapper) {
  const ct = (req.headers['content-type'] || '').toLowerCase();
  const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (ct.startsWith('application/json')) {
    let j;
    try {
      j = raw.trim() === '' ? undefined : JSON.parse(raw);
    } catch {
      return BODY_INVALID;
    }
    if (j === undefined) return BODY_INVALID;
    if (j === null) return {};
    if (typeof j !== 'object' || Array.isArray(j)) return BODY_INVALID;
    const w = ci(j, wrapper);
    if (!w || w.v === null) return {};
    if (typeof w.v !== 'object' || Array.isArray(w.v)) return BODY_INVALID;
    return { json: w.v };
  }
  if (ct.startsWith('application/x-www-form-urlencoded')) {
    const p = new URLSearchParams(raw);
    const o = {};
    for (const k of new Set(p.keys())) o[k] = p.getAll(k);
    return { form: o };
  }
  return {};
}

// ---------------------------------------------------------------- auth
function softAuth(req, _res, next) {
  req.me = null;
  let token = '';
  const h = req.headers.authorization || '';
  if (h.length > 6 && h.slice(0, 6).toUpperCase() === 'TOKEN ') token = h.slice(6);
  else {
    const q = req.query.access_token;
    token = Array.isArray(q) ? q[0] || '' : q || '';
  }
  if (token) {
    const claims = parseToken(token);
    if (claims) req.me = users.find((u) => u.id === claims.id) || null;
    else req.badToken = true;
  } else req.noToken = true;
  next();
}
function strictAuth(req, res, next) {
  softAuth(req, res, () => {
    if (req.noToken) return res.status(401).json(err1('token', 'is missing'));
    if (req.badToken) return res.status(401).json(err1('token', 'is invalid'));
    next();
  });
}

// ---------------------------------------------------------------- serializers
const isFollowing = (me, u) => !!me && follows.has(`${me.id}:${u.id}`);
const profile = (u, me) => ({ username: u.username, bio: nullIfEmpty(u.bio), image: nullIfEmpty(u.image), following: isFollowing(me, u) });
const userView = (u) => ({ username: u.username, email: u.email, bio: nullIfEmpty(u.bio), image: nullIfEmpty(u.image), token: genToken(u.id) });
const favCount = (a) => [...favorites].filter((k) => k.endsWith(`:${a.id}`)).length;
const isFav = (a, me) => !!me && favorites.has(`${me.id}:${a.id}`);
function articleView(a, me, full) {
  const author = users.find((u) => u.id === a.authorId);
  const o = { title: a.title, slug: a.slug, description: a.description };
  if (full) o.body = a.body;
  Object.assign(o, {
    createdAt: ts(a.createdAt),
    updatedAt: ts(a.updatedAt),
    author: profile(author, me),
    tagList: [...a.tags].sort(),
    favorited: isFav(a, me),
    favoritesCount: favCount(a),
  });
  return o;
}
const commentView = (c, me) => ({
  id: c.id,
  body: c.body,
  createdAt: ts(c.createdAt),
  updatedAt: ts(c.updatedAt),
  author: profile(users.find((u) => u.id === c.authorId), me),
});
const liveArticle = (slug) => articles.find((a) => a.slug === slug && !a.deleted);

// ---------------------------------------------------------------- users
function registerUser(req, res) {
  const b = bindWrapper(req, 'user');
  if (b === BODY_INVALID) return res.status(422).json(err1('body', 'is invalid'));
  const get = (k) => {
    if (b.json) {
      const f = ci(b.json, k);
      if (!f || f.v === null) return '';
      return f.v;
    }
    if (b.form) return (b.form[k] || [''])[0];
    return '';
  };
  const f = { username: get('username'), email: get('email'), password: get('password'), bio: get('bio'), image: get('image') };
  if (Object.values(f).some((v) => typeof v !== 'string')) return res.status(422).json(err1('body', 'is invalid'));
  const errs = {};
  const rules = {
    username: ['required', 'min=4', 'max=255'],
    email: ['required', 'email'],
    password: ['required', 'min=8', 'max=255'],
    bio: ['max=1024'],
    image: ['url'],
  };
  for (const [k, r] of Object.entries(rules)) {
    const m = check(f[k], r);
    if (m) errs[k] = [m];
  }
  if (Object.keys(errs).length) return res.status(422).json(errors(sortedKeys(errs)));
  if (users.some((u) => u.username === f.username)) return res.status(409).json(err1('username', 'has already been taken'));
  if (users.some((u) => u.email === f.email)) return res.status(409).json(err1('email', 'has already been taken'));
  const u = { id: users.length + 1, username: f.username, email: f.email, bio: f.bio, image: f.image || null, hash: hashPassword(f.password) };
  users.push(u);
  res.status(201).json({ user: userView(u) });
}
function login(req, res) {
  const b = bindWrapper(req, 'user');
  if (b === BODY_INVALID) return res.status(422).json(err1('body', 'is invalid'));
  const get = (k) => {
    if (b.json) {
      const f = ci(b.json, k);
      return !f || f.v === null ? '' : f.v;
    }
    if (b.form) return (b.form[k] || [''])[0];
    return '';
  };
  const email = get('email');
  const password = get('password');
  if (typeof email !== 'string' || typeof password !== 'string') return res.status(422).json(err1('body', 'is invalid'));
  const errs = {};
  let m = check(email, ['required', 'email']);
  if (m) errs.email = [m];
  m = check(password, ['required', 'min=8', 'max=255']);
  if (m) errs.password = [m];
  if (Object.keys(errs).length) return res.status(422).json(errors(sortedKeys(errs)));
  const u = users.find((x) => x.email === email);
  if (!u || !checkPassword(password, u.hash)) return res.status(401).json(err1('credentials', 'invalid'));
  res.status(200).json({ user: userView(u) });
}
/** Tri-state fields of the update validators: absent / null / value / wrong type. */
function nullable(obj, key, kind) {
  const f = ci(obj, key);
  if (!f) return { set: false };
  if (f.v === null) return { set: true, valid: false, value: kind === 'list' ? null : '' };
  if (kind === 'string' && typeof f.v !== 'string') return { set: true, invalid: true, valid: false, value: '' };
  if (kind === 'list' && !(Array.isArray(f.v) && f.v.every((x) => typeof x === 'string'))) return { set: true, invalid: true, valid: false, value: null };
  return { set: true, valid: true, value: f.v };
}
function updateUser(req, res) {
  const me = req.me;
  const b = bindWrapper(req, 'user');
  if (b === BODY_INVALID) return res.status(422).json(err1('body', 'is invalid'));
  const o = b.json || {};
  const F = {
    username: nullable(o, 'username', 'string'),
    email: nullable(o, 'email', 'string'),
    password: nullable(o, 'password', 'string'),
    bio: nullable(o, 'bio', 'string'),
    image: nullable(o, 'image', 'string'),
  };
  const errs = {};
  const rules = { username: ['required', 'min=4', 'max=255'], email: ['required', 'email'], password: ['required', 'min=8', 'max=255'] };
  for (const [k, r] of Object.entries(rules)) if (F[k].set) {
    const m = check(F[k].value, r);
    if (m) errs[k] = [m];
  }
  for (const [k, v] of Object.entries(F)) if (v.invalid) errs[k] = ['is invalid'];
  if (Object.keys(errs).length) return res.status(422).json(errors(sortedKeys(errs)));
  const upd = { ...me };
  if (F.username.set) upd.username = F.username.value;
  if (F.email.set) upd.email = F.email.value;
  if (F.bio.set) upd.bio = F.bio.value;
  if (F.image.set) upd.image = !F.image.valid || F.image.value === '' ? null : F.image.value;
  if (F.password.set) upd.hash = hashPassword(F.password.value);
  if (upd.email !== me.email && users.some((u) => u.email === upd.email))
    return res.status(422).json(err1('database', 'UNIQUE constraint failed: user_models.email'));
  Object.assign(me, upd);
  res.status(200).json({ user: userView(me) });
}

// ---------------------------------------------------------------- profiles
const findUser = (name) => users.find((u) => u.username === name);
const profileGet = (req, res) => {
  const u = findUser(req.params.username);
  if (!u) return res.status(404).json(err1('profile', 'not found'));
  res.status(200).json({ profile: profile(u, req.me) });
};
const follow = (on) => (req, res) => {
  const u = findUser(req.params.username);
  if (!u) return res.status(404).json(err1('profile', 'not found'));
  if (on) follows.add(`${req.me.id}:${u.id}`);
  else follows.delete(`${req.me.id}:${u.id}`);
  res.status(200).json({ profile: profile(u, req.me) });
};

// ---------------------------------------------------------------- articles
const atoi = (s) => (/^[+-]?\d+$/.test(s ?? '') ? Number.parseInt(s, 10) : null);
const first = (q) => (Array.isArray(q) ? q[0] : q) ?? '';
function page(list, req) {
  const off = atoi(first(req.query.offset));
  const lim = atoi(first(req.query.limit));
  const offset = off === null || off < 0 ? 0 : off;
  const limit = lim === null ? 20 : lim;
  return limit < 0 ? list.slice(offset) : list.slice(offset, offset + limit);
}
const newestFirst = (list) => [...list].sort((a, b) => b.seq - a.seq);
function listArticles(req, res) {
  const tag = first(req.query.tag);
  const author = first(req.query.author);
  const fav = first(req.query.favorited);
  let list = articles.filter((a) => !a.deleted);
  if (tag) list = tags.includes(tag) ? list.filter((a) => a.tags.includes(tag)) : [];
  else if (author) {
    const u = findUser(author);
    list = u ? list.filter((a) => a.authorId === u.id) : [];
  } else if (fav) {
    const u = findUser(fav);
    list = u ? list.filter((a) => favorites.has(`${u.id}:${a.id}`)) : [];
  }
  const sorted = newestFirst(list);
  res.status(200).json({ articles: page(sorted, req).map((a) => articleView(a, req.me, false)), articlesCount: sorted.length });
}
function feed(req, res) {
  const followed = new Set([...follows].filter((k) => k.startsWith(`${req.me.id}:`)).map((k) => Number(k.split(':')[1])));
  const sorted = newestFirst(articles.filter((a) => !a.deleted && followed.has(a.authorId)));
  res.status(200).json({ articles: page(sorted, req).map((a) => articleView(a, req.me, false)), articlesCount: sorted.length });
}
const articleGet = (req, res) => {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  res.status(200).json({ article: articleView(a, req.me, true) });
};
function addTags(names) {
  for (const t of names) if (!tags.includes(t)) tags.push(t);
}
function createArticle(req, res) {
  const b = bindWrapper(req, 'article');
  if (b === BODY_INVALID) return res.status(422).json(err1('body', 'is invalid'));
  const get = (k) => {
    if (b.json) {
      const f = ci(b.json, k);
      return !f || f.v === null ? '' : f.v;
    }
    if (b.form) return (b.form[k] || [''])[0];
    return '';
  };
  let tagList = [];
  if (b.json) {
    const f = ci(b.json, 'tagList');
    if (f && f.v !== null) {
      if (!Array.isArray(f.v) || !f.v.every((x) => typeof x === 'string')) return res.status(422).json(err1('body', 'is invalid'));
      tagList = f.v;
    }
  } else if (b.form) tagList = b.form.tagList || [];
  const f = { title: get('title'), description: get('description'), body: get('body') };
  if (Object.values(f).some((v) => typeof v !== 'string')) return res.status(422).json(err1('body', 'is invalid'));
  const errs = {};
  for (const [k, r] of Object.entries({ title: ['required', 'min=4'], description: ['required', 'max=2048'], body: ['required', 'max=2048'] })) {
    const m = check(f[k], r);
    if (m) errs[k] = [m];
  }
  if (Object.keys(errs).length) return res.status(422).json(errors(sortedKeys(errs)));
  const now = Date.now();
  const names = [...new Set(tagList)];
  addTags(names);
  const slug = uniqueSlug(makeSlug(f.title));
  usedSlugs.add(slug);
  const a = { id: articles.length + 1, seq: ++articleSeq, slug, title: f.title, description: f.description, body: f.body, authorId: req.me.id, tags: names, createdAt: now, updatedAt: now, deleted: false };
  articles.push(a);
  res.status(201).json({ article: articleView(a, req.me, true) });
}
function updateArticle(req, res) {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  if (a.authorId !== req.me.id) return res.status(403).json(err1('article', 'forbidden'));
  const b = bindWrapper(req, 'article');
  if (b === BODY_INVALID) return res.status(422).json(err1('body', 'is invalid'));
  const o = b.json || {};
  const F = {
    title: nullable(o, 'title', 'string'),
    description: nullable(o, 'description', 'string'),
    body: nullable(o, 'body', 'string'),
    tagList: nullable(o, 'tagList', 'list'),
  };
  const errs = {};
  for (const [k, r] of Object.entries({ title: ['required', 'min=4'], description: ['required', 'max=2048'], body: ['required', 'max=2048'] })) if (F[k].set) {
    const m = check(F[k].value, r);
    if (m) errs[k] = [m];
  }
  if (F.tagList.set && F.tagList.value === null) errs.tagList = ["can't be null"];
  for (const [k, v] of Object.entries(F)) if (v.invalid) errs[k] = ['is invalid'];
  if (Object.keys(errs).length) return res.status(422).json(errors(sortedKeys(errs)));
  let changed = false;
  for (const k of ['title', 'description', 'body']) if (F[k].set) {
    a[k] = F[k].value;
    changed = true;
  }
  if (F.title.set) {
    const base = makeSlug(F.title.value);
    if (base !== a.slug) {
      a.slug = uniqueSlug(base);
      usedSlugs.add(a.slug);
    }
  }
  if (changed) a.updatedAt = Date.now();
  if (F.tagList.set) {
    a.tags = [...new Set(F.tagList.value)];
    addTags(a.tags);
  }
  res.status(200).json({ article: articleView(a, req.me, true) });
}
function deleteArticle(req, res) {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  if (a.authorId !== req.me.id) return res.status(403).json(err1('article', 'forbidden'));
  a.deleted = true;
  res.status(204).end();
}
const favorite = (on) => (req, res) => {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  if (on) favorites.add(`${req.me.id}:${a.id}`);
  else favorites.delete(`${req.me.id}:${a.id}`);
  res.status(200).json({ article: articleView(a, req.me, true) });
};
function createComment(req, res) {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  const b = bindWrapper(req, 'comment');
  if (b === BODY_INVALID) return res.status(422).json(err1('body', 'is invalid'));
  let body = '';
  if (b.json) {
    const f = ci(b.json, 'body');
    body = !f || f.v === null ? '' : f.v;
  } else if (b.form) body = (b.form.body || [''])[0];
  if (typeof body !== 'string') return res.status(422).json(err1('body', 'is invalid'));
  const m = check(body, ['required', 'max=2048']);
  if (m) return res.status(422).json(errors({ body: [m] }));
  const now = Date.now();
  const c = { id: comments.length + 1, articleId: a.id, authorId: req.me.id, body, createdAt: now, updatedAt: now, deleted: false };
  comments.push(c);
  res.status(201).json({ comment: commentView(c, req.me) });
}
function deleteComment(req, res) {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  const idText = req.params.id;
  const id = /^\d+$/.test(idText) && Number(idText) <= 4294967295 ? Number(idText) : null;
  const c = id === null ? null : comments.find((x) => x.id === id && x.articleId === a.id && !x.deleted);
  if (!c) return res.status(404).json(err1('comment', 'not found'));
  if (c.authorId !== req.me.id) return res.status(403).json(err1('comment', 'forbidden'));
  c.deleted = true;
  res.status(204).end();
}
function listComments(req, res) {
  const a = liveArticle(req.params.slug);
  if (!a) return res.status(404).json(err1('article', 'not found'));
  res.status(200).json({ comments: comments.filter((c) => c.articleId === a.id && !c.deleted).map((c) => commentView(c, req.me)) });
}

// ---------------------------------------------------------------- routes (same table as the reference)
app.post('/api/users', registerUser);
app.post('/api/users/login', login);
app.get('/api/articles/feed', strictAuth, feed);
app.get('/api/articles', softAuth, listArticles);
app.get('/api/articles/:slug', softAuth, articleGet);
app.get('/api/articles/:slug/comments', softAuth, listComments);
app.get('/api/tags', (_req, res) => res.status(200).json({ tags: [...tags] }));
app.get('/api/profiles/:username', softAuth, profileGet);
app.get('/api/user', strictAuth, (req, res) => res.status(200).json({ user: userView(req.me) }));
app.put('/api/user', strictAuth, updateUser);
app.post('/api/profiles/:username/follow', strictAuth, follow(true));
app.delete('/api/profiles/:username/follow', strictAuth, follow(false));
app.post('/api/articles', strictAuth, createArticle);
app.put('/api/articles/:slug', strictAuth, updateArticle);
app.delete('/api/articles/:slug', strictAuth, deleteArticle);
app.post('/api/articles/:slug/favorite', strictAuth, favorite(true));
app.delete('/api/articles/:slug/favorite', strictAuth, favorite(false));
app.post('/api/articles/:slug/comments', strictAuth, createComment);
app.delete('/api/articles/:slug/comments/:id', strictAuth, deleteComment);
app.get('/api/ping', (_req, res) => res.status(200).json({ message: 'pong' }));

// Gin answers anything else with a plain 404 (method not allowed handling is off)
app.use((_req, res) => res.status(404).type('text/plain').send('404 page not found'));
// body-parser and other errors
app.use((_err, _req, res, _next) => res.status(400).type('text/plain').send(''));

app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
