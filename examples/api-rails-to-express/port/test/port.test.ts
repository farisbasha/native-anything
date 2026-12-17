import assert from 'node:assert/strict';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { can } from '../src/ability.js';
import { railsJson } from '../src/app.js';
import { config } from '../src/config.js';
import { Ctx } from '../src/http/ctx.js';
import { markdown } from '../src/markdown.js';
import { cacheFragment, castInt, castString, cacheVersion, findId, jsonTime, pageOf, toI } from '../src/rails.js';

// The values in this file were produced by Ruby China itself (curl against the original in the proof rig), not by this port.

test('JSON time is UTC with three truncated digits, as ActiveSupport prints it', () => {
  assert.equal(jsonTime('2026-12-01 10:00:00'), '2026-12-01T10:00:00.000Z');
  assert.equal(jsonTime('2026-12-16 21:10:42.261999'), '2026-12-16T21:10:42.261Z');
  assert.equal(jsonTime(null), null);
});

test('the fragment cache is keyed by updated_at in microseconds', async () => {
  assert.equal(cacheVersion('2026-12-16 21:10:42.261999'), '20261216211042261999');
  let built = 0;
  const build = async () => ({ n: ++built });
  assert.deepEqual(await cacheFragment('t', 1, '', '2026-12-01 10:00:00', build), { n: 1 });
  // a counter changed without touching updated_at: the old fragment is served (the original's behaviour)
  assert.deepEqual(await cacheFragment('t', 1, '', '2026-12-01 10:00:00', build), { n: 1 });
  assert.deepEqual(await cacheFragment('t', 1, '', '2026-12-01 10:00:01', build), { n: 2 });
});

test('Rails type casts', () => {
  assert.equal(castInt('12abc'), 12);
  assert.equal(castInt('abc'), 0);
  assert.equal(castInt('  '), null);
  assert.equal(castInt(5.9), 5);
  assert.equal(castString(42), '42');
  assert.equal(castString(true), 't');
  assert.equal(castString(['a', 1]), '["a", 1]');
  assert.equal(toI('7'), 7);
  assert.throws(() => toI(['x']));
  assert.equal(findId('3abc'), 3);
  assert.equal(findId('99999999999'), null);
  assert.deepEqual(pageOf(undefined, 20), { offset: 0, limit: 20 });
  assert.throws(() => pageOf(-1, 20));
});

test('JSON escapes the same characters Rails does', () => {
  assert.equal(railsJson({ a: '<p>x & y</p>' }), '{"a":"\\u003cp\\u003ex \\u0026 y\\u003c/p\\u003e"}');
});

test('the seeded Devise hash is bcrypt over password plus pepper', async () => {
  const hash = '$2y$10$EHpcYz/yuUngFtY5jSRdtusUEIr1updKjGC8Sy6LpWu5LEosqkhPC';
  assert.equal(await bcrypt.compare(`password123${config.devisePepper}`, hash), true);
  assert.equal(await bcrypt.compare('password123', hash), false);
});

test('markdown: output as the original prints it for the covered subset', () => {
  assert.equal(markdown('Hello **world**.'), '<p>Hello <strong>world</strong>.</p>');
  assert.equal(
    markdown('Second reply, thanks @alice'),
    '<p>Second reply, thanks <a href="/alice" class="user-mention" title="@alice"><i>@</i>alice</a></p>',
  );
  assert.equal(markdown('a\n\nb'), '<p>a</p>\n\n<p>b</p>');
  assert.equal(markdown('see #3F'), '<p>see <a href="#reply3" class="at_floor" data-floor="3">#3F</a></p>');
  assert.equal(markdown('[l](https://example.com/p)'), '<p><a href="https://example.com/p" rel="nofollow" target="_blank" title="">l</a></p>');
  assert.equal(markdown('http://foo.com/bar'), '<p><a href="http://foo.com/bar" rel="nofollow" target="_blank">http://foo.com/bar</a></p>');
  assert.equal(markdown('  '), null);
});

test('abilities follow the state of the user', () => {
  const member = { id: 2, state: 1, email: 'a@b.c', created_at: '2026-12-01 00:00:00' };
  const own = { kind: 'Topic' as const, topic: { user_id: 2, replies_count: 0, lock_node: false } };
  const other = { kind: 'Topic' as const, topic: { user_id: 3, replies_count: 0, lock_node: false } };
  assert.equal(can(member, 'update', own), true);
  assert.equal(can(member, 'update', other), false);
  assert.equal(can({ ...member, state: 90 }, 'update', other), true);
  assert.equal(can({ ...member, state: 99 }, 'ban', other), true);
  assert.equal(can({ ...member, state: 2 }, 'create', { kind: 'TopicClass' }), false);
  assert.equal(can(null, 'read', other), true);
  assert.equal(can(null, 'create', { kind: 'ReplyClass' }), false);
  const closed = { kind: 'Reply' as const, reply: { user_id: 2 }, topicClosed: true };
  assert.equal(can(member, 'update', closed), false);
  assert.equal(can({ ...member, state: 90 }, 'update', closed), true);
});

test('requires! and optional! report the original messages', () => {
  const c = new Ctx({} as never, {} as never, () => ({ limit: '500' }));
  assert.throws(() => c.requires('title'), { message: 'param is missing or the value is empty or invalid: title' });
  assert.throws(() => c.optional('limit', { values: { from: 1, to: 150 } }), {
    message: 'param is missing or the value is empty or invalid: param: limit value only allowed in: 1..150',
  });
  const d = new Ctx({} as never, {} as never, () => ({ platform: 'web' }));
  assert.throws(() => d.requires('platform', { values: ['ios', 'android'] }), { message: /only allowed in: \["ios", "android"\]/ });
});
