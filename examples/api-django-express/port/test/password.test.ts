import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPassword, makePassword, newSessionId } from '../src/password.js';

// Produced by Django 5.2.1: make_password("s3cret-pw", salt="abcdefghijklmnopqrstuv")
const DJANGO_HASH = 'pbkdf2_sha256$1000000$abcdefghijklmnopqrstuv$Xam6SViHv8dSJVrRLRe0i7TPrWdrleSvLcLPO4L3vkk=';

test('a hash written by Django verifies here', async () => {
  assert.equal(await checkPassword('s3cret-pw', DJANGO_HASH), true);
  assert.equal(await checkPassword('s3cret-pX', DJANGO_HASH), false);
});

test('a hash written here has the Django format and round-trips', async () => {
  const h = await makePassword('hunter2hunter2', 1000);
  assert.match(h, /^pbkdf2_sha256\$1000\$[A-Za-z0-9]{22}\$[A-Za-z0-9+/]{43}=$/);
  assert.equal(await checkPassword('hunter2hunter2', h), true);
  assert.equal(await checkPassword('nope', h), false);
});

test('unknown algorithms and malformed encodings never match', async () => {
  assert.equal(await checkPassword('x', 'md5$salt$abc'), false);
  assert.equal(await checkPassword('x', 'pbkdf2_sha256$abc$salt$hash'), false);
  assert.equal(await checkPassword('x', '!unusable'), false);
});

test('session ids are 43 url-safe characters like secrets.token_urlsafe(32)', () => {
  assert.match(newSessionId(), /^[A-Za-z0-9_-]{43}$/);
});
