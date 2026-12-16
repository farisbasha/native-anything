import assert from 'node:assert/strict';
import { test } from 'node:test';
import { issue, verify } from '../src/jwt.js';

const SECRET = 'django-insecure-2jr-1j1%i(%pqej_8_ujp9l2n1vl%^i9y390o^n&nj_(z8!+ke';
// Produced by PyJWT 2.x with the jwt-ninja payload: exp 4102444800 (2100-01-01), user 7, session "sess-abc"
const PYJWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0eXBlIjoiYWNjZXNzIiwiZXhwIjo0MTAyNDQ0ODAwLCJ1c2VyX2lkIjo3LCJzZXNzaW9uX2lkIjoic2Vzcy1hYmMifQ.TECMln8NlnSXzpFJqbdMTNTBlVz2QUImsCDqZCoCgYk';

test('a token issued by Django (PyJWT) verifies and exposes the claims', () => {
  assert.deepEqual(verify(PYJWT, SECRET), { type: 'access', exp: 4102444800, user_id: 7, session_id: 'sess-abc' });
});

test('a token issued here is byte-identical to PyJWT output', () => {
  const t = issue({ type: 'access', exp: 4102444800, user_id: 7, session_id: 'sess-abc' }, SECRET);
  assert.equal(t, PYJWT);
});

test('wrong key, tampering, garbage and wrong algorithm are all invalid_token', () => {
  assert.equal(verify(PYJWT, 'other'), 'invalid_token');
  assert.equal(verify(`${PYJWT}x`, SECRET), 'invalid_token');
  assert.equal(verify('garbage', SECRET), 'invalid_token');
  assert.equal(verify('a.b.c', SECRET), 'invalid_token');
  const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${PYJWT.split('.')[1]}.`;
  assert.equal(verify(none, SECRET), 'invalid_token');
});

test('an expired token is expired_token, a token with odd claims is invalid_payload_format', () => {
  assert.equal(verify(PYJWT, SECRET, 4102444801), 'expired_token');
  const bad = issue({ type: 'access', exp: 4102444800, user_id: 'x' as unknown as number, session_id: 's' }, SECRET);
  assert.equal(verify(bad, SECRET), 'invalid_payload_format');
});
