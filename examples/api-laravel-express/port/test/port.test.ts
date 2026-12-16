import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import type { Knex } from 'knex';
import { issue, verify } from '../src/jwt.js';
import { slug } from '../src/slug.js';
import { errorBody, passwordMin, regex, validate } from '../src/validation.js';

// Values below were produced by the Laravel app itself (php artisan tinker, same APP_KEY), not by this port.
const APP_KEY = 'base64:cndhLWNvbmR1aXQtbGFyYXZlbC1maXh0dXJlLWtleSE=';
const LARAVEL_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjcsImlhdCI6NTM5NzM2MzM3MiwiZXhwIjo1Mzk3MzYzMzcyfQ==.YjIxZTRlZWY0ZWVmNjlhNzM0MmI5M2FjZmVhOGM4ZDJjN2EyMmExYmNmYTI0NTFmNDNiNmJmYmRlMTNmYWI0MA==';
const LARAVEL_HASH = '$2y$10$.keBryLp0dyzwOPDOg/7Du/cWU8sJyKmoesJGvhd3JCihSlIjtkU6';

const noDb = (() => {
  throw new Error('no database in this test');
}) as unknown as Knex;

test('a token issued by Laravel verifies here with the same key', () => {
  const c = verify(LARAVEL_TOKEN, APP_KEY, 1_800_000_000);
  assert.equal(c?.sub, 7);
});

test('a token issued here is byte-compatible with the Laravel format', () => {
  const t = issue(7, APP_KEY, 3600, 1_800_000_000);
  const [h, , s] = t.split('.');
  assert.equal(h, LARAVEL_TOKEN.split('.')[0]);
  assert.match(s, /^[A-Za-z0-9+/]+=*$/);
  assert.equal(verify(t, APP_KEY, 1_800_000_100)?.sub, 7);
});

test('tokens fail when tampered, expired, signed with another key or malformed', () => {
  const t = issue(1, APP_KEY, 60, 1_800_000_000);
  assert.equal(verify(t, 'other-key', 1_800_000_010), null);
  assert.equal(verify(t, APP_KEY, 1_800_000_061), null);
  const [h, p, s] = t.split('.');
  const forged = Buffer.from(JSON.stringify({ sub: 2, exp: 1_900_000_000 })).toString('base64');
  assert.equal(verify(`${h}.${forged}.${s}`, APP_KEY, 1_800_000_010), null);
  assert.equal(verify('a.b', APP_KEY), null);
  assert.equal(verify('!!!.@@@.###', APP_KEY), null);
  assert.ok(p);
});

test('bcrypt hashes written by Laravel ($2y$) are accepted', async () => {
  assert.equal(await bcrypt.compare('password123', LARAVEL_HASH.replace(/^\$2y\$/, '$2a$')), true);
  assert.equal(await bcrypt.compare('nope', LARAVEL_HASH.replace(/^\$2y\$/, '$2a$')), false);
});

test('slug matches Str::slug', () => {
  assert.equal(slug('Ünïcode Tïtle @ home_base 100% — ok'), 'unicode-title-at-home-base-100-ok');
  assert.equal(slug('Hello World!'), 'hello-world');
  assert.equal(slug('  --Trim me--  '), 'trim-me');
});

test('validation messages and order follow Laravel', async () => {
  const rules = {
    username: ['required', 'string', regex(/^[\p{L}\p{N}._-]+$/u), 'max:255'],
    email: ['required', 'string', 'email'],
    password: ['required', 'string', passwordMin(8)],
  };
  const empty = await validate(noDb, {}, rules);
  assert.deepEqual(empty.errors, {
    username: ['The username field is required.'],
    email: ['The email field is required.'],
    password: ['The password field is required.'],
  });
  assert.equal(errorBody(empty.errors).message, 'The username field is required. (and 2 more errors)');
  const bad = await validate(noDb, { username: 'a b', email: 'nope', password: 'short' }, rules);
  assert.deepEqual(bad.errors, {
    username: ['The username format is invalid.'],
    email: ['The email must be a valid email address.'],
    password: ['The password must be at least 8 characters.'],
  });
  // null is "present" for `string` but fails `required` first and stops the attribute (shouldStopValidating)
  const nul = await validate(noDb, { username: null }, rules);
  assert.deepEqual(nul.errors.username, ['The username field is required.']);
});

test('sometimes, nullable and wildcard rules', async () => {
  const rules = {
    bio: ['sometimes', 'nullable', 'string'],
    image: ['sometimes', 'nullable', 'string', 'url'],
    tagList: ['sometimes', 'array'],
    'tagList.*': ['required', 'string', 'max:3'],
    limit: ['sometimes', 'integer', 'min:0'],
  };
  assert.deepEqual((await validate(noDb, {}, rules)).errors, {});
  assert.deepEqual((await validate(noDb, { bio: null, image: null }, rules)).errors, {});
  const r = await validate(noDb, { image: 'not a url', tagList: ['ok', 'toolong', null], limit: '-1' }, rules);
  assert.deepEqual(r.errors, {
    image: ['The image must be a valid URL.'],
    'tagList.1': ['The tag list.1 must not be greater than 3 characters.'],
    'tagList.2': ['The tag list.2 field is required.'],
    limit: ['The limit must be at least 0.'],
  });
  assert.deepEqual((await validate(noDb, { limit: 'abc' }, rules)).errors, { limit: ['The limit must be an integer.'] });
});

test('required_without_all / required_with (article update rules)', async () => {
  const rules = {
    title: ['string', 'required_without_all:description,body'],
    description: ['string', 'required_without_all:title,body'],
    body: ['string', 'required_without_all:title,description'],
  };
  const r = await validate(noDb, {}, rules);
  assert.equal(r.errors.title?.[0], 'The title field is required when none of description / body are present.');
  assert.deepEqual((await validate(noDb, { body: 'x' }, rules)).errors, {});
});
