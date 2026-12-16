import assert from 'node:assert/strict';
import { test } from 'node:test';
import { suggest } from '../src/core/util/suggest.js';

const NAMES = ['assess', 'a11y', 'conformance', 'flows', 'ledger', 'matrix', 'web', 'mcp'];

test('suggest finds single-character typos', () => {
  assert.equal(suggest('asess', NAMES), 'assess');
  assert.equal(suggest('mcpp', NAMES), 'mcp');
  assert.equal(suggest('matrx', NAMES), 'matrix');
});

test('suggest handles adjacent transpositions', () => {
  assert.equal(suggest('wbe', NAMES), 'web');
  assert.equal(suggest('flwos', NAMES), 'flows');
  assert.equal(suggest('ledgre', NAMES), 'ledger');
});

test('suggest returns undefined when nothing is within edit distance 2', () => {
  assert.equal(suggest('xyzzy', NAMES), undefined);
  assert.equal(suggest('unknowncommand', NAMES), undefined);
  assert.equal(suggest('web', []), undefined);
});

test('suggest breaks ties alphabetically', () => {
  assert.equal(suggest('ca', ['cb', 'ba']), 'ba');
  assert.equal(suggest('aa', ['ac', 'ab']), 'ab');
});
