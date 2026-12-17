import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_BODY_NORMALISE } from '../../src/modes/api/config.js';
import { normaliseJson, normaliseText } from '../../src/modes/api/compare/normalise.js';
import { NORMALISERS } from '../../src/modes/api/normalisers/registry.js';

// The rule runs through the same code the comparator uses; `extra` is how a registered rule is switched on.
const ctx = { opts: { ...DEFAULT_BODY_NORMALISE, extra: { '{{id}}': true } }, captured: { list: [] } };

describe('{{id}} normaliser', () => {
  it('hides what is volatile', () => {
    assert.ok(NORMALISERS.has('{{id}}'), 'add the registry line to src/modes/api/normalisers/builtin.ts');
    assert.deepEqual(normaliseJson({ ref: 'TODO-1' }, ctx), { ref: '<{{id}}>' }); // TODO(adapter)
    assert.equal(normaliseText('see TODO-2', ctx), 'see <{{id}}>');
  });

  it('is idempotent', () => {
    const once = normaliseJson({ ref: 'TODO-1' }, ctx);
    assert.deepEqual(normaliseJson(once, ctx), once);
  });

  it('must still differ: values that are not volatile stay different', () => {
    assert.notDeepEqual(normaliseJson({ name: 'alice' }, ctx), normaliseJson({ name: 'bob' }, ctx));
  });
});
