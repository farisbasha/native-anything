// Offline stand-in for koa-vue-notes-api (github.com/johndatserakis/koa-vue-notes-api, MIT, read at 5bfcbfb7, 18 June 2020: the
// API the application was written for; the next and last upstream commit only changes its README). It answers only what the
// application calls, under /api/v1, with the shapes that API's controllers return (read 18 December 2026):
//   POST /user/authenticate        {username, password} -> {data: {accessToken, refreshToken}}; missing field 404, unknown user 401
//                                  INVALID_CREDENTIALS, wrong password 400 INVALID_DATA (the API's 401 is thrown inside its own
//                                  try block and rethrown as 400)
//   POST /user/refreshAccessToken  {username, refreshToken} -> new tokens, or 400 INVALID_REFRESH_TOKEN
//   POST /user/signup              Joi rules of the API (first message only), DUPLICATE_USERNAME, DUPLICATE_EMAIL -> {data: {id}}
//   POST /user/forgot              {email, url, type} -> {data: {passwordResetToken}}; unknown email 400 INVALID_DATA; no mail sent
//   POST /user/reset               {passwordResetToken, email, password} -> {data: {}}
//   GET  /notes                    (Bearer) ?sort (title contains), order, page, limit -> {data: {notes}} newest first
//   GET|PUT|DELETE /notes/:id, POST /notes   (Bearer) as the note controller; a missing note is {data: {note: {}}}
// Errors as koa-json-error 3.1 with the API's production postFormat: {error: {code, message}, message, status, statusCode, expose}.
// CORS as kcors with origin "*". The data is ours (fixtures.json: an invented user and invented notes).
// Determinism: the tokens are fixed (an HS256-shaped JWT with a fixed iat and an exp of 1 January 2031, a fixed refresh token);
// the notes return to fixtures.json on every successful sign-in, so each state that signs in starts from the same notes, in
// whatever order the states run; signup and reset answer as the API does but store nothing (a new account or password would
// change what the next capture run sees: a taken username, a sign-in that fails). No reset script is needed. Created notes get ids from 1001, timestamps from the fixed date 2026-03-02T09:00:00Z.
// Usage: node server.mjs [port]   (default 18095)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const port = Number(process.argv[2] ?? 18095);
const fixtures = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures.json'), 'utf8'));
let db;
const resetStore = () => {
  db = structuredClone(fixtures);
  db.nextNoteId = 1001;
  db.nextUserId = 3;
};
resetStore();

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const publicUser = (u) => ({ id: u.id, token: u.token, username: u.username, email: u.email, isAdmin: u.isAdmin });
const tokenFor = (u) =>
  [b64({ alg: 'HS256', typ: 'JWT' }), b64({ data: publicUser(u), iat: 1772442000, exp: 1924992000 }), 'offline-proof-signature'].join('.');
const refreshFor = (u) => `offline-refresh-${u.username}-0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJ`.slice(0, 64);
const fixedNow = '2026-03-02T09:00:00.000Z';

const send = (res, status, body) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
  });
  res.end(body === undefined ? '' : JSON.stringify(body));
};
// ctx.throw(status, {error: {code, message}}) through http-errors and koa-json-error (stack and name removed in production)
const fail = (res, status, code, message) =>
  send(res, status, {
    error: { code, message },
    message: http.STATUS_CODES[status],
    status,
    statusCode: status,
    expose: status < 500,
  });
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
const bearerUser = (req) => {
  const h = req.headers.authorization ?? '';
  const [scheme, token] = h.split(' ');
  if (!/^Bearer$/i.test(scheme ?? '')) return null;
  return db.users.find((u) => tokenFor(u) === token) ?? null;
};

// @hapi/joi 16 messages, first failing rule only, in the order of the API's schema
const joiSignup = (b) => {
  const str = (k, min, max) => {
    const v = b[k];
    if (v === undefined) return `"${k}" is required`;
    if (typeof v !== 'string') return `"${k}" must be a string`;
    if (v === '') return `"${k}" is not allowed to be empty`;
    if (v.length < min) return `"${k}" length must be at least ${min} characters long`;
    if (v.length > max) return `"${k}" length must be less than or equal to ${max} characters long`;
    return null;
  };
  for (const k of ['firstName', 'lastName']) {
    const e = str(k, 1, 25);
    if (e) return e;
    if (!/^[a-zA-Z0-9]+$/.test(b[k])) return `"${k}" must only contain alpha-numeric characters`;
  }
  let e = str('username', 3, 100);
  if (e) return e;
  if (!/[a-zA-Z0-9@]/.test(b.username))
    return `"username" with value "${b.username}" fails to match the required pattern: /[a-zA-Z0-9@]/`;
  if (b.email === undefined) return '"email" is required';
  if (b.email === '') return '"email" is not allowed to be empty';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return '"email" must be a valid email';
  e = str('password', 8, 35);
  if (e) return e;
  for (const k of Object.keys(b)) if (!['firstName', 'lastName', 'username', 'email', 'password'].includes(k)) return `"${k}" is not allowed`;
  return null;
};

const handlers = {
  'POST /user/authenticate': async (req, res) => {
    const b = await readBody(req);
    if (!b.username || !b.password) return fail(res, 404, 400, 'INVALID_DATA');
    const u = db.users.find((x) => x.username === b.username);
    if (!u) return fail(res, 401, 400, 'INVALID_CREDENTIALS');
    if (u.password !== b.password) return fail(res, 400, 400, 'INVALID_DATA');
    resetStore();
    const fresh = db.users.find((x) => x.username === b.username) ?? u;
    send(res, 200, { data: { accessToken: tokenFor(fresh), refreshToken: refreshFor(fresh) } });
  },
  'POST /user/refreshAccessToken': async (req, res) => {
    const b = await readBody(req);
    if (!b.username || !b.refreshToken) return fail(res, 401, 400, 'NO_REFRESH_TOKEN');
    const u = db.users.find((x) => x.username === b.username && refreshFor(x) === b.refreshToken);
    if (!u) return fail(res, 400, 400, 'INVALID_REFRESH_TOKEN');
    send(res, 200, { data: { accessToken: tokenFor(u), refreshToken: refreshFor(u) } });
  },
  'POST /user/signup': async (req, res) => {
    const b = await readBody(req);
    const e = joiSignup(b);
    if (e) return fail(res, 400, 400, e);
    if (db.users.some((x) => x.username === b.username)) return fail(res, 400, 400, 'DUPLICATE_USERNAME');
    if (db.users.some((x) => x.email === b.email)) return fail(res, 400, 400, 'DUPLICATE_EMAIL');
    // answered as the API does, but the account is not stored (see the header): the next run must not find it taken
    send(res, 200, { data: { id: db.nextUserId } });
  },
  'POST /user/forgot': async (req, res) => {
    const b = await readBody(req);
    if (!b.email || !b.url || !b.type) return fail(res, 404, 400, 'INVALID_DATA');
    if (!db.users.some((x) => x.email === b.email)) return fail(res, 400, 400, 'INVALID_DATA');
    send(res, 200, { data: { passwordResetToken: db.passwordResetToken } });
  },
  'POST /user/checkPasswordResetToken': async (req, res) => {
    const b = await readBody(req);
    if (!b.passwordResetToken || !b.email) return fail(res, 404, 400, 'INVALID_DATA');
    if (b.passwordResetToken !== db.passwordResetToken) return fail(res, 404, 400, 'INVALID_TOKEN');
    send(res, 200, { data: {} });
  },
  'POST /user/reset': async (req, res) => {
    const b = await readBody(req);
    if (!b.email) return fail(res, 400, 400, '"email" is required');
    if (!b.password) return fail(res, 400, 400, '"password" is required');
    if (b.password.length < 8) return fail(res, 400, 400, '"password" length must be at least 8 characters long');
    if (!b.passwordResetToken) return fail(res, 400, 400, '"passwordResetToken" is required');
    const u = db.users.find((x) => x.email === b.email);
    if (!u || b.passwordResetToken !== db.passwordResetToken) return fail(res, 404, 400, 'INVALID_TOKEN');
    // answered as the API does, but the password is not changed (see the header): later sign-ins keep working
    send(res, 200, { data: {} });
  },
};

const noteRoutes = async (req, res, user, rest) => {
  if (rest === '' && req.method === 'GET') {
    const q = Object.fromEntries(new URL(req.url, 'http://x').searchParams);
    if (!q.order || !q.page || !q.limit) return send(res, 400, { message: 'INVALID_ROUTE_OPTIONS', status: 400, statusCode: 400, expose: true });
    const dir = q.order === 'asc' ? 1 : -1;
    const notes = db.notes
      .filter((n) => n.userId === user.id && n.title.toLowerCase().includes((q.sort ?? '').toLowerCase()))
      .sort((a, b) => dir * (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id - b.id))
      .slice(+q.page * +q.limit, +q.page * +q.limit + +q.limit);
    return send(res, 200, { data: { notes } });
  }
  if (rest === '' && req.method === 'POST') {
    const b = await readBody(req);
    for (const k of ['title', 'content']) {
      if (b[k] === undefined) return send(res, 400, { message: `"${k}" is required`, status: 400, statusCode: 400, expose: true });
      if (b[k] === '') return send(res, 400, { message: `"${k}" is not allowed to be empty`, status: 400, statusCode: 400, expose: true });
    }
    const note = { id: db.nextNoteId++, userId: user.id, title: b.title, content: b.content, ipAddress: '127.0.0.1' };
    db.notes.push({ ...note, createdAt: fixedNow, updatedAt: null });
    return send(res, 200, { data: { note } });
  }
  const id = Number(rest.slice(1));
  if (!rest.startsWith('/') || !id) return fail(res, 400, 400, 'INVALID_DATA');
  const found = db.notes.find((n) => n.id === id);
  if (req.method === 'GET') {
    return send(res, 200, { data: { note: found ? { id: found.id, userId: found.userId, title: found.title, content: found.content } : {} } });
  }
  if (!found || found.userId !== user.id) return fail(res, 400, 400, 'INVALID_DATA');
  if (req.method === 'PUT') {
    const b = await readBody(req);
    Object.assign(found, b, { updatedAt: fixedNow, ipAddress: '127.0.0.1' });
    return send(res, 200, {
      data: {
        note: { id: found.id, userId: found.userId, title: found.title, content: found.content, ipAddress: '127.0.0.1', updatedAt: fixedNow },
      },
    });
  }
  if (req.method === 'DELETE') {
    db.notes = db.notes.filter((n) => n !== found);
    return send(res, 200, { data: {} });
  }
  return fail(res, 404, 404, 'Not Found');
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET,HEAD,PUT,POST,DELETE,PATCH',
        'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '',
      });
      return res.end();
    }
    if (!url.pathname.startsWith('/api/v1/')) return fail(res, 404, 404, 'Not Found');
    const p = url.pathname.slice('/api/v1'.length);
    const h = handlers[`${req.method} ${p}`];
    if (h) return h(req, res);
    if (p === '/notes' || p.startsWith('/notes/')) {
      const user = bearerUser(req);
      if (!user) return fail(res, 401, 401, 'AUTHENTICATION_ERROR');
      return noteRoutes(req, res, user, p.slice('/notes'.length));
    }
    fail(res, 404, 404, 'Not Found');
  })
  .listen(port, '127.0.0.1');
