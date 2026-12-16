import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Reply } from '../src/errors.js';
import { Collector, MISSING, intParam, jsonBody, read, str, strList, strOrEmpty } from '../src/validation.js';

test('str: missing, type, blank and length messages are pydantic/Ninja wording', () => {
  const c = new Collector();
  str(c, 'a', MISSING);
  str(c, 'b', 5);
  str(c, 'c', null);
  str(c, 'd', '', { blankBefore: true });
  str(c, 'e', '', { blankAfter: true });
  str(c, 'f', 'x'.repeat(61), { max: 60 });
  str(c, 'g', 'bad', { email: true });
  assert.deepEqual(c.errors, {
    a: ['Field required'],
    b: ['Input should be a valid string'],
    c: ['Input should be a valid string'],
    d: ["can't be blank"],
    e: ["can't be blank"],
    f: ['String should have at most 60 characters'],
    g: ['is invalid'],
  });
});

test('str: a valid email is normalised and a nullable field keeps null', () => {
  const c = new Collector();
  assert.equal(str(c, 'e', 'A@B.com', { email: true }), 'A@b.com');
  assert.equal(str(c, 'n', null, { nullable: true }), null);
  assert.equal(c.failed, false);
});

test('read treats anything that is not an object as having no attributes', () => {
  assert.equal(read('x', 'user'), MISSING);
  assert.equal(read(null, 'user'), MISSING);
  assert.equal(read([], 'user'), MISSING);
  assert.equal(read({ user: 1 }, 'user'), 1);
});

test('intParam follows pydantic lax int parsing', () => {
  const c = new Collector();
  assert.equal(intParam(c, 'limit', undefined, 20), 20);
  assert.equal(intParam(c, 'limit', ' 5 '), 5);
  assert.equal(intParam(c, 'limit', '-3'), -3);
  assert.equal(intParam(c, 'limit', '1.5'), undefined);
  assert.equal(intParam(c, 'offset', ''), undefined);
  assert.deepEqual(c.errors, {
    limit: ['Input should be a valid integer, unable to parse string as an integer'],
    offset: ['Input should be a valid integer, unable to parse string as an integer'],
  });
});

test('strList reports a bad item under its index and a non-list under the field', () => {
  const c = new Collector();
  assert.deepEqual(strList(c, 'tagList', ['a', 'b']), ['a', 'b']);
  assert.equal(strList(c, 'tagList', 'a'), undefined);
  assert.equal(strList(c, 'tagList', null), undefined);
  assert.equal(strList(c, 'tagList', ['a', 5]), undefined);
  assert.deepEqual(c.errors, { tagList: ['Input should be a valid list', 'Input should be a valid list'], 1: ['Input should be a valid string'] });
});

test('strOrEmpty: object or absent is "not given", null is blank, a number is the union error', () => {
  const c = new Collector();
  assert.equal(strOrEmpty(c, 'bio', MISSING), MISSING);
  assert.equal(strOrEmpty(c, 'bio', {}), MISSING);
  assert.equal(strOrEmpty(c, 'bio', null), '');
  assert.equal(strOrEmpty(c, 'bio', 'hi'), 'hi');
  assert.equal(strOrEmpty(c, 'bio', 5), undefined);
  assert.deepEqual(c.errors, { str: ['Input should be a valid string'], _Empty: ['Input should be a valid dictionary or instance of _Empty'] });
});

test('jsonBody: no body is 422 on `data`, invalid JSON is 400', () => {
  assert.throws(
    () => jsonBody(undefined),
    (e: unknown) => e instanceof Reply && e.status === 422 && JSON.stringify(e.body) === '{"errors":{"data":["Field required"]}}',
  );
  assert.throws(
    () => jsonBody(Buffer.from('nope')),
    (e: unknown) => e instanceof Reply && e.status === 400 && JSON.stringify(e.body) === '{"detail":"Cannot parse request body"}',
  );
  assert.deepEqual(jsonBody(Buffer.from('{"a":1}')), { a: 1 });
});
