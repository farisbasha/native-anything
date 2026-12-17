// Offline stand-in for supra-api-nodejs (github.com/zmts/supra-api-nodejs, MIT), the API the application was written for.
// It answers only what the application calls, with the shapes that API's source returns (read 17 December 2026):
//   POST /auth/login           {email, password, fingerprint} -> {success, data: {accessToken, refreshToken}} or 403 INVALID_CREDENTIALS_ERROR
//   POST /auth/refresh-tokens  -> the same tokens (only called when localStorage says a refresh token exists)
//   POST /auth/logout          (Bearer) -> {success, message}
//   GET  /users/current        (Bearer) -> {success, data: user without the password} or 401
//   GET  /posts                ?page, ?limit (one of the API's allowed values), ?filter[userId]; ?offset is accepted and ignored,
//                              as the API's QueryMiddleware does. -> {success, data: [...]} with X-Total-Count
// CORS as the API's CorsMiddleware: the request's origin, credentials allowed, X-Total-Count exposed. Errors as its
// ErrorResponse: {success: false, status, code, message}. The data is ours (fixtures.json, invented names and titles). Nothing
// is written, so no reset is needed. The access token is a fixed unsigned JWT whose exp is 1 January 2031: the page's clock is frozen
// at 2 March 2026, so it never counts as expired. Usage: node server.mjs [port]   (default 18095)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const port = Number(process.argv[2] ?? 18095);
const db = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures.json'), 'utf8'));
const user = db.users[0];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/=+$/, '');
const accessToken = [
  b64({ alg: 'HS512', typ: 'JWT' }),
  b64({ tokenType: 'TOKEN_TYPE_ACCESS', userRole: user.role, email: user.email, iss: 'supra-api', sub: user.id, exp: 1924992000 }),
  'offline-proof-signature',
].join('.');
const refreshToken = '0b6c5c3e-8a43-4f0e-9a3b-5d1f2f6c7a10';
const LIMITS = [4, 6, 8, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

const send = (req, res, status, body, extra = {}) => {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-credentials': 'true',
    'access-control-allow-origin': req.headers.origin || req.headers.host || '*',
    'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE',
    'access-control-allow-headers': 'Origin, X-Requested-With, Content-Type, Accept, token, authorization, Authorization',
    'access-control-expose-headers': 'X-Total-Count',
    ...extra,
  });
  res.end(status === 204 ? '' : JSON.stringify(body));
};
const fail = (req, res, status, code, message) => send(req, res, status, { success: false, status, code, message });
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
const signedIn = (req) => req.headers.authorization === `Bearer ${accessToken}`;

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const route = `${req.method} ${url.pathname}`;
    if (req.method === 'OPTIONS') return send(req, res, 204, null);
    if (route === 'POST /auth/login' || route === 'POST /auth/refresh-tokens') {
      const body = await readBody(req);
      if (!body.fingerprint) return fail(req, res, 400, 'VALIDATION_ERROR', "'body.fingerprint' field is required.");
      if (route === 'POST /auth/login' && (body.email !== user.email || body.password !== user.password)) {
        return fail(req, res, 403, 'INVALID_CREDENTIALS_ERROR', 'Invalid credentials');
      }
      return send(req, res, 200, { success: true, data: { accessToken, refreshToken } }, {
        'set-cookie': `refreshToken=${refreshToken}; Path=/auth; HttpOnly`,
      });
    }
    if (route === 'POST /auth/logout') {
      if (!signedIn(req)) return fail(req, res, 401, 'TOKEN_VERIFY_ERROR', 'Token verify error');
      return send(req, res, 200, { success: true, message: 'User is logged out from current session.' });
    }
    if (route === 'GET /users/current') {
      if (!signedIn(req)) return fail(req, res, 401, 'TOKEN_VERIFY_ERROR', 'Token verify error');
      const { password, ...data } = user;
      return send(req, res, 200, { success: true, data });
    }
    if (route === 'GET /posts') {
      const allowed = ['offset', 'page', 'limit', 'filter[userId]', 'orderBy[field]', 'orderBy[direction]'];
      const extra = [...url.searchParams.keys()].filter((k) => !allowed.includes(k));
      if (extra.length) return fail(req, res, 400, 'VALIDATION_ERROR', `Extra keys found in 'query' payload: [${extra}]`);
      const page = Number(url.searchParams.get('page')) || 0;
      const limit = Number(url.searchParams.get('limit')) || 10;
      if (!LIMITS.includes(limit)) return fail(req, res, 400, 'VALIDATION_ERROR', "Invalid 'query.limit' field");
      const owner = url.searchParams.get('filter[userId]');
      const all = db.posts.filter((p) => !owner || p.userId === owner);
      return send(req, res, 200, { success: true, data: all.slice(page * limit, page * limit + limit) }, {
        'x-total-count': String(all.length),
      });
    }
    return fail(req, res, 404, 'ROUTE_NOT_FOUND_ERROR', 'Route not found');
  })
  .listen(port, '127.0.0.1');
