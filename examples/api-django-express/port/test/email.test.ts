import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validEmail } from '../src/email.js';

test('addresses are normalised like pydantic validate_email', () => {
  assert.equal(validEmail('U2@X.COM'), 'U2@x.com');
  assert.equal(validEmail(' u3@x.com '), 'u3@x.com');
  assert.equal(validEmail('Bob <u4@x.com>'), 'u4@x.com');
  assert.equal(validEmail('first.last+tag@sub.example.org'), 'first.last+tag@sub.example.org');
});

test('invalid syntax and special-use domains are rejected', () => {
  for (const bad of ['bad', 'a@b', '@x.com', 'a@@x.com', 'a..b@x.com', '.a@x.com', 'a@x.test', 'a@x.localhost', 'a@x.local', 'a b@x.com', 'a@-x.com', 'a@x.123', '']) {
    assert.equal(validEmail(bad), null, bad);
  }
});
