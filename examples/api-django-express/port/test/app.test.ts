import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import knex from 'knex';
import { createApp } from '../src/app.js';
import { createEvents } from '../src/events.js';

// These routes answer before touching the database, so the Knex instance never connects.
const db = knex({ client: 'pg', connection: 'postgres://nobody@127.0.0.1:1/none' });
const sent: string[] = [];
const app = createApp({ db, secret: 'k', events: createEvents({ send: async (to) => void sent.push(to) }, ''), pbkdf2Iterations: 1000 });
let base = '';
const server = app.listen(0);
before(() => {
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.close();
  await db.destroy();
});

const call = async (method: string, path: string, init: { body?: string; headers?: Record<string, string> } = {}) => {
  const r = await fetch(base + path, { method, ...init });
  return { status: r.status, type: r.headers.get('content-type'), allow: r.headers.get('allow'), text: await r.text() };
};

test('unknown URL: Django HTML 404', async () => {
  const r = await call('GET', '/api/nope');
  assert.equal(r.status, 404);
  assert.match(r.type ?? '', /^text\/html/);
  assert.match(r.text, /<h1>Not Found<\/h1>/);
});

test('trailing slash is a different URL (404), like Django without APPEND_SLASH on /api', async () => {
  assert.equal((await call('GET', '/api/tags/')).status, 404);
});

test('known path, wrong method: 405 with the allowed methods', async () => {
  const r = await call('PATCH', '/api/user');
  assert.equal(r.status, 405);
  assert.equal(r.allow, 'GET, PUT');
  assert.equal(r.text, 'Method not allowed');
  assert.equal((await call('OPTIONS', '/api/articles')).status, 405);
  assert.equal((await call('HEAD', '/api/tags')).status, 405);
});

test('no token on a protected route: 401 with the {"errors": {"token": ["is missing"]}} envelope', async () => {
  const r = await call('GET', '/api/user');
  assert.equal(r.status, 401);
  assert.deepEqual(JSON.parse(r.text), { errors: { token: ['is missing'] } });
  assert.equal((await call('GET', '/api/user', { headers: { authorization: 'Basic x' } })).status, 401);
  assert.equal((await call('GET', '/api/user?token=abc')).status, 401);
});

test('registration validation: 422 with Ninja error keys, 400 for a body that is not JSON', async () => {
  const json = { 'content-type': 'application/json' };
  const post = (body: string) => call('POST', '/api/users', { body, headers: json });
  assert.deepEqual(JSON.parse((await post('{"user":{}}')).text), {
    errors: { email: ['Field required'], password: ['Field required'], username: ['Field required'] },
  });
  assert.deepEqual(JSON.parse((await post('{}')).text), { errors: { user: ['Field required'] } });
  assert.deepEqual(JSON.parse((await post('{"user":{"email":"","password":"","username":""}}')).text), {
    errors: { email: ["can't be blank"], password: ["can't be blank"], username: ["can't be blank"] },
  });
  assert.deepEqual(JSON.parse((await post('{"user":{"email":"bad","password":"x","username":1}}')).text), {
    errors: { email: ['is invalid'], username: ['Input should be a valid string'] },
  });
  const nojson = await post('nope');
  assert.equal(nojson.status, 400);
  assert.deepEqual(JSON.parse(nojson.text), { detail: 'Cannot parse request body' });
  const empty = await call('POST', '/api/users');
  assert.equal(empty.status, 422);
  assert.deepEqual(JSON.parse(empty.text), { errors: { data: ['Field required'] } });
});

test('query validation happens before the database: limit=abc is 422, a negative limit is the HTML 500', async () => {
  // auth fails first on /feed, so use the public list route
  const r = await call('GET', '/api/articles?limit=abc');
  assert.equal(r.status, 422);
  assert.deepEqual(JSON.parse(r.text), { errors: { limit: ['Input should be a valid integer, unable to parse string as an integer'] } });
  const neg = await call('GET', '/api/articles?limit=-1');
  assert.equal(neg.status, 500);
  assert.match(neg.text, /Server Error \(500\)/);
});

test('a garbage token on a protected route is an unhandled APIError: HTML 500 (OLD quirk kept)', async () => {
  const r = await call('GET', '/api/user', { headers: { authorization: 'Token garbage' } });
  assert.equal(r.status, 500);
  assert.match(r.type ?? '', /^text\/html/);
});
