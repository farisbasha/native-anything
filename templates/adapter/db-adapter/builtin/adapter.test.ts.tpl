import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { {{camel}}Adapter } from '../../src/modes/api/db/{{id}}.js';

describe('{{id}} database adapter', () => {
  it('is described and declares its required connection fields', () => {
    assert.equal({{camel}}Adapter.id, '{{id}}');
    assert.ok(Array.isArray({{camel}}Adapter.required));
    // TODO(adapter): run it against a seeded database (container in CI) and compare with a committed golden rows file:
    // nulls, unicode, big integers, timestamps.
  });
});
